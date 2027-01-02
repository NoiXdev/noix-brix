import {
    TASK_LIST_LABELS,
    createTaskClearer,
    formatLabel,
    movePanelFocus,
    taskOutcome,
    taskSummary,
    type TaskClearer,
    type TaskGroup,
    type TaskLike,
} from '@noix-dev/brix-core';
import {
    Fragment,
    useEffect,
    useRef,
    useState,
    type ComponentPropsWithRef,
    type FocusEvent,
    type KeyboardEvent,
    type ReactNode,
} from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { useControllableState } from '../../lib/useControllableState';
import { UploadIcon } from '../icon';
import { METER_BAR_FILL, meterBarFillClass, meterBarTrackClass } from '../meter/meterBarClasses';
import { PopoverPanel } from '../popover-panel';
import { PROGRESS_BAR_SWEEP } from '../progress-bar/progressBarClasses';
import { TaskList } from './TaskList';
import type { TaskItem } from './tasks';
import {
    TASK_TRAY_BAR,
    TASK_TRAY_FAILED,
    TASK_TRAY_GLYPH,
    TASK_TRAY_PANEL,
    TASK_TRAY_STATUS,
    TASK_TRAY_TRIGGER,
} from './taskListClasses';

export type TaskTrayProps = Omit<
    ComponentPropsWithRef<'button'>,
    'children' | 'onCancel' | 'onPause' | 'onResume' | 'onRetry' | 'onOpen' | 'onRemove'
> & {
    /** The tasks, passed to the list. */
    items: TaskItem[];
    /** The list's name and the head's title. */
    label?: string;
    /** The level of the list's title as a heading, as `TaskList`'s `headingLevel`. */
    headingLevel?: 1 | 2 | 3 | 4 | 5;
    /** Draws the list's rows by state. */
    grouped?: boolean;
    /** The rows a group shows before its Show all button. */
    groupLimit?: number;
    /**
     * Removes a done task this many ms after it is first seen done, whether the panel is open or
     * shut; held while the pointer or the focus is inside the open panel.
     */
    clearDoneAfter?: number;
    /** The trigger's text and the start of its name; "{count} running" when not given. */
    summary?: string;
    /** The trigger's bar, 0 to 1; indeterminate while anything runs when not given. */
    summaryValue?: number | null;
    /** Keeps the trigger drawn with no tasks. */
    persistent?: boolean;
    /** Whether the panel is open. */
    open?: boolean;
    /** Whether the panel is open at first, while `open` is not given. */
    defaultOpen?: boolean;
    /** Called with the panel's next open state. */
    onOpenChange?: (open: boolean) => void;
    /** The list's groups shown in full. */
    expanded?: TaskGroup[];
    /** The list's groups shown in full at first, while `expanded` is not given. */
    defaultExpanded?: TaskGroup[];
    /** Called with the list's groups shown in full when one is shown or folded. */
    onExpandedChange?: (expanded: TaskGroup[]) => void;
    /** A task's Cancel was pressed: called with its id. */
    onCancel?: (id: string) => void;
    /** A running task's Pause was pressed (with `pausable`). */
    onPause?: (id: string) => void;
    /** A paused task's Resume was pressed. */
    onResume?: (id: string) => void;
    /** A failed or cancelled task's Try again was pressed. */
    onRetry?: (id: string) => void;
    /** A done task's Open was pressed. */
    onOpen?: (id: string) => void;
    /** A finished task's Remove was pressed, or `clearDoneAfter` ran out: the caller removes it. */
    onRemove?: (id: string) => void;
    /** The list's Cancel all was pressed. */
    onCancelAll?: () => void;
    /** The list's Clear finished was pressed. */
    onClearFinished?: () => void;
    /** The glyph before a task's name, passed to the list. */
    icon?: (props: { item: TaskItem }) => ReactNode;
    /** More controls at the end of the list's head. */
    headAction?: ReactNode;
};

/** The input types that take no text, whose arrows the panel keeps. */
const NOT_TEXT = new Set(['checkbox', 'radio', 'button', 'submit', 'reset', 'image']);

/** A text-entry control, a select or an editable owns its arrow keys. */
function ownsArrows(target: Element | null): boolean {
    const field = target?.closest('input, textarea, select, [contenteditable="true"]');
    if (!field) return false;
    return !(field instanceof HTMLInputElement && NOT_TEXT.has(field.type));
}

const seen = (items: readonly TaskItem[]): TaskLike[] =>
    items.map(({ id, state, tone }) => ({ id, state, tone }));

/**
 * The status-bar summary of an application's background work, a button that opens the task list
 * above it.
 *
 * The trigger reads the caller's `summary`, else "{count} running" from the items, else "All tasks
 * finished" once nothing is left; it draws a small bar (`summaryValue`, 0 to 1, or indeterminate
 * while anything runs, and full in the outcome's tone once nothing is left: danger if a task failed,
 * warning if a done task carries that tone, else success) and the failure count as a solid badge.
 * Its name is the summary, and with failures the summary and the count. Without tasks the trigger
 * is not drawn, unless `persistent`, when it reads "Nothing running."; when it stops being drawn
 * while the panel is open, the panel closes.
 *
 * The panel is `PopoverPanel`, opening above the trigger and aligned to its end, with the
 * notification list's width; its focus, Escape and outside-press rules are the shell's. ArrowDown
 * and ArrowUp move focus through its controls, wrapping. Inside it is a `TaskList`, given every
 * list prop and callback, so the list's "drawn only for a callback" holds through the tray. While
 * the panel is shut, the list's outcomes are spoken by the tray's own status line, outside the
 * panel. `className` and every other attribute land on the trigger.
 *
 * `clearDoneAfter` is the tray's, not the panel's list's, so a shut tray clears itself: the tray
 * holds the timers for as long as it is mounted, and while the panel is open the list's rule
 * applies (the pointer or the focus inside the panel holds every timer); they resume on close.
 */
export function TaskTray({
    items,
    label,
    headingLevel,
    grouped,
    groupLimit,
    clearDoneAfter,
    summary,
    summaryValue,
    persistent = false,
    open: openProp,
    defaultOpen = false,
    onOpenChange,
    expanded,
    defaultExpanded,
    onExpandedChange,
    onCancel,
    onPause,
    onResume,
    onRetry,
    onOpen,
    onRemove,
    onCancelAll,
    onClearFinished,
    icon,
    headAction,
    className,
    ...rest
}: TaskTrayProps) {
    const labels = useFamilyLabels(TASK_LIST_LABELS);
    const [open, setOpen] = useControllableState<boolean>({
        value: openProp,
        defaultValue: defaultOpen,
        onChange: onOpenChange,
    });

    const counts = taskSummary(items);
    const drawn = items.length > 0 || persistent;
    const summaryText =
        summary ??
        (counts.unfinished > 0
            ? formatLabel(labels.taskListSummary, { count: String(counts.unfinished) })
            : items.length > 0
              ? labels.taskListAllDone
              : labels.taskListEmpty);
    const failedText = formatLabel(labels.taskListSummaryFailed, { count: String(counts.failed) });
    const name =
        counts.failed > 0
            ? formatLabel(labels.taskTrayName, { summary: summaryText, failed: failedText })
            : summaryText;

    let width: number | 'sweep' | null;
    let tone = counts.tone;
    if (counts.unfinished === 0) width = items.length > 0 ? 100 : null;
    else if (
        summaryValue === undefined ||
        summaryValue === null ||
        !Number.isFinite(summaryValue)
    ) {
        width = 'sweep';
        tone = null;
    } else {
        const share = Math.min(Math.max(summaryValue, 0), 1) * 100;
        width = share > 0 ? share : null;
        tone = null;
    }

    useEffect(() => {
        if (!drawn && open) setOpen(false);
    }, [drawn, open, setOpen]);

    // ---- Outcomes while the panel is shut -----------------------------------------------------
    const [spoken, setSpoken] = useState('');
    const before = useRef<TaskLike[] | null>(null);
    useEffect(() => {
        const now = seen(items);
        const outcome = before.current !== null && !open ? taskOutcome(before.current, now) : null;
        before.current = now;
        if (outcome === null) return;
        const item = items.find((task) => task.id === outcome.id);
        setSpoken(
            outcome.kind === 'all-done'
                ? labels.taskListAllDone
                : formatLabel(
                      outcome.kind === 'failed'
                          ? labels.taskListAnnounceFailed
                          : labels.taskListAnnounceDone,
                      { name: item?.name ?? '' },
                  ),
        );
        // eslint-disable-next-line react-hooks/exhaustive-deps -- runs on a new task array only
    }, [items]);
    // Opening the panel empties the line, so a text spoken before is not spoken again on closing.
    // State derived from a prop, set during render, which React allows.
    const [wasOpen, setWasOpen] = useState(open);
    if (wasOpen !== open) {
        setWasOpen(open);
        if (open) setSpoken('');
    }
    // An emptied list forgets what it said, so an old outcome is never spoken again.
    const empty = items.length === 0;
    const [wasEmpty, setWasEmpty] = useState(empty);
    if (wasEmpty !== empty) {
        setWasEmpty(empty);
        if (empty) setSpoken('');
    }

    const panel = useRef<HTMLDivElement | null>(null);
    /** ArrowDown and ArrowUp move through the panel, unless a field the caller put there owns them. */
    function onPanelKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
        if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
        const target = event.target as HTMLElement;
        if (ownsArrows(target)) return;
        event.preventDefault();
        movePanelFocus(panel.current, event.key === 'ArrowDown' ? 1 : -1);
    }

    // ---- Self-clearing, the tray's for as long as it is mounted -------------------------------
    const clearer = useRef<TaskClearer | null>(null);
    const inside = useRef({ pointer: false, focus: false });
    const removeRef = useRef(onRemove);
    useEffect(() => {
        removeRef.current = onRemove;
    });
    useEffect(() => {
        const made = createTaskClearer((taskId) => removeRef.current?.(taskId));
        clearer.current = made;
        return () => {
            made.dispose();
            clearer.current = null;
        };
    }, []);
    useEffect(() => {
        clearer.current?.sync(items, clearDoneAfter);
    }, [items, clearDoneAfter]);
    const syncHeld = (isOpen: boolean) =>
        clearer.current?.setHeld(isOpen && (inside.current.pointer || inside.current.focus));
    useEffect(() => {
        if (!open) inside.current = { pointer: false, focus: false };
        syncHeld(open);
    }, [open]);
    const onPanelPointerEnter = () => {
        inside.current.pointer = true;
        syncHeld(open);
    };
    const onPanelPointerLeave = () => {
        inside.current.pointer = false;
        syncHeld(open);
    };
    const onPanelFocus = () => {
        inside.current.focus = true;
        syncHeld(open);
    };
    const onPanelBlur = (event: FocusEvent<HTMLDivElement>) => {
        const next = event.relatedTarget as Node | null;
        if (next !== null && panel.current?.contains(next)) return;
        inside.current.focus = false;
        syncHeld(open);
    };

    return (
        <Fragment>
            {drawn ? (
                <PopoverPanel
                    open={open}
                    onOpenChange={setOpen}
                    side="top"
                    align="end"
                    collisionPadding={8}
                    className={TASK_TRAY_PANEL}
                    trigger={
                        <button
                            {...rest}
                            type="button"
                            data-slot="task-tray-trigger"
                            aria-label={name}
                            className={cn(TASK_TRAY_TRIGGER, className)}
                        >
                            <UploadIcon aria-hidden="true" className={TASK_TRAY_GLYPH} />
                            <span data-slot="task-tray-summary">{summaryText}</span>
                            <span
                                aria-hidden="true"
                                data-slot="task-tray-bar"
                                className={cn(meterBarTrackClass('sm'), TASK_TRAY_BAR)}
                            >
                                {width === 'sweep' ? (
                                    <span
                                        data-slot="task-tray-fill"
                                        className={cn(PROGRESS_BAR_SWEEP, meterBarFillClass())}
                                    />
                                ) : width !== null ? (
                                    <span
                                        data-slot="task-tray-fill"
                                        className={cn(METER_BAR_FILL, meterBarFillClass(tone))}
                                        style={{ width: `${width}%` }}
                                    />
                                ) : null}
                            </span>
                            {counts.failed > 0 ? (
                                <span
                                    aria-hidden="true"
                                    data-slot="task-tray-failed"
                                    className={TASK_TRAY_FAILED}
                                >
                                    {failedText}
                                </span>
                            ) : null}
                        </button>
                    }
                    panel={
                        <div
                            ref={panel}
                            data-slot="task-tray"
                            onKeyDown={onPanelKeyDown}
                            onPointerEnter={onPanelPointerEnter}
                            onPointerLeave={onPanelPointerLeave}
                            onFocus={onPanelFocus}
                            onBlur={onPanelBlur}
                        >
                            <TaskList
                                items={items}
                                label={label}
                                headingLevel={headingLevel}
                                grouped={grouped}
                                groupLimit={groupLimit}
                                expanded={expanded}
                                defaultExpanded={defaultExpanded}
                                onExpandedChange={onExpandedChange}
                                onCancel={onCancel}
                                onPause={onPause}
                                onResume={onResume}
                                onRetry={onRetry}
                                onOpen={onOpen}
                                onRemove={onRemove}
                                onCancelAll={onCancelAll}
                                onClearFinished={onClearFinished}
                                icon={icon}
                                headAction={headAction}
                            />
                        </div>
                    }
                />
            ) : null}
            <p data-slot="task-tray-status" role="status" className={TASK_TRAY_STATUS}>
                {spoken}
            </p>
        </Fragment>
    );
}
