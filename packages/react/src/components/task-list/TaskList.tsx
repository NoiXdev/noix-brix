import {
    TASK_LIST_LABELS,
    formatLabel,
    groupTasks,
    taskActions,
    taskOutcome,
    taskTone,
    type TaskAction,
    type TaskGroup,
    type TaskState,
} from '@noix-dev/brix-core';
import {
    Fragment,
    useEffect,
    useId,
    useLayoutEffect,
    useRef,
    useState,
    type ComponentPropsWithRef,
    type ComponentType,
    type ReactNode,
    type SVGProps,
} from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { useControllableState } from '../../lib/useControllableState';
import {
    CircleStopIcon,
    DownloadIcon,
    ExternalLinkIcon,
    PauseIcon,
    PlayIcon,
    RotateCcwIcon,
    UploadIcon,
    XIcon,
} from '../icon';
import { ProgressBar } from '../progress-bar';
import type { TaskItem } from './tasks';
import {
    TASK_LIST,
    TASK_LIST_ACTION,
    TASK_LIST_ACTIONS,
    TASK_LIST_COUNT,
    TASK_LIST_ERROR,
    TASK_LIST_GLYPH,
    TASK_LIST_GROUP_COUNT,
    TASK_LIST_GROUP_HEADING,
    TASK_LIST_GROUP_HEADING_STICKY,
    TASK_LIST_GROUP_MORE,
    TASK_LIST_HEAD,
    TASK_LIST_HEAD_ACTION,
    TASK_LIST_HEAD_ACTIONS,
    TASK_LIST_ICON,
    TASK_LIST_ITEM,
    TASK_LIST_LIST,
    TASK_LIST_MAIN,
    TASK_LIST_NAME,
    TASK_LIST_PART,
    TASK_LIST_READOUT,
    TASK_LIST_SCROLL,
    TASK_LIST_STATE,
    TASK_LIST_STATE_FAILED,
    TASK_LIST_STATUS,
    TASK_LIST_STATUS_SHOWN,
    TASK_LIST_TITLE,
} from './taskListClasses';

type TaskListProps = Omit<
    ComponentPropsWithRef<'div'>,
    'children' | 'onCancel' | 'onPause' | 'onResume' | 'onRetry' | 'onOpen' | 'onRemove'
> & {
    /** The tasks, in the order they are drawn (within their group, with `grouped`). */
    items: TaskItem[];
    /** The list's name and the head's title; "Background tasks" when not given. */
    label?: string;
    /** Draws the rows by state, failed first, each group capped at `groupLimit`. */
    grouped?: boolean;
    /** The rows a group shows before its Show all button. */
    groupLimit?: number;
    /** Removes a done task this many ms after it is first seen done. */
    clearDoneAfter?: number;
    /** The groups shown in full; the others show their first `groupLimit` rows. */
    expanded?: TaskGroup[];
    /** The groups shown in full at first, while `expanded` is not given. */
    defaultExpanded?: TaskGroup[];
    /** Called with the groups shown in full when a Show all or Show fewer button is pressed. */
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
    /** The head's Cancel all was pressed. */
    onCancelAll?: () => void;
    /** The head's Clear finished was pressed. */
    onClearFinished?: () => void;
    /** The glyph before a task's name, over the `kind` glyph. */
    icon?: (props: { item: TaskItem }) => ReactNode;
    /** More controls at the end of the head, after the list's own actions. */
    headAction?: ReactNode;
};

type Glyph = ComponentType<SVGProps<SVGSVGElement>>;
const GLYPH: Record<TaskAction, Glyph> = {
    cancel: CircleStopIcon,
    pause: PauseIcon,
    resume: PlayIcon,
    retry: RotateCcwIcon,
    open: ExternalLinkIcon,
    remove: XIcon,
};

type Timer = { handle?: ReturnType<typeof setTimeout>; left: number; at: number };
type Seen = { id: string; state: TaskState; tone?: TaskItem['tone'] };
const seen = (items: TaskItem[]): Seen[] =>
    items.map(({ id, state, tone }) => ({ id, state, tone }));

/**
 * A list of the background work an application runs: each task with a progress bar, a state and
 * its actions, and the list's own actions.
 *
 * A row is four lines, always in this order: the task's name (cut to one line, its whole text in
 * `title`), the state word and the caller's readout (each part kept on one line), the bar
 * (`ProgressBar` at `sm`, named by the task's name, its value text the state word and the readout),
 * and the current item or, for a failed task, its error. A queued task draws an empty track. The
 * bar and the state word take the task's `tone`, else the state's: paused and cancelled neutral,
 * done success, failed danger, queued and running the primary fill.
 *
 * A row offers up to two actions chosen by its state (`taskActions` in core): Cancel while queued,
 * Pause (when `pausable`) and Cancel while running, Resume and Cancel while paused, Open and Remove
 * when done, Try again and Remove when failed or cancelled. A button is drawn only while its
 * callback is given, and is described by the task's name. The buttons are keyed by position, so a
 * focused Pause that becomes Resume keeps focus; when the focused button's row loses that position
 * focus moves to the row's first action, and when the row leaves, to the next remaining row's
 * first action, else the previous one's, else the panel the list is in, else the list's root. The
 * head offers Cancel all while something is unfinished and Clear finished while something is done
 * or cancelled, each only while its callback is given.
 *
 * With `grouped`, the rows are drawn by state in a fixed order (failed first, then running,
 * waiting and finished), each group's first `groupLimit` rows and a button that shows the rest
 * (`expanded`), under sticky headings in a region of its own that scrolls at 26rem.
 *
 * The status line says outcomes only, one at a time and never at mount (`taskOutcome` in core): a
 * failure, else every task finished, else the first task that finished; never progress or a
 * cancel. With no task it shows the empty label. With `clearDoneAfter`, a done task is removed
 * (`onRemove` called once per id) that many ms after it is first seen done, never a failed or
 * cancelled one, held while the pointer or focus is inside the list and restarted with at least a
 * second when both leave. `className` and every other attribute land on the root.
 */
export function TaskList({
    items,
    label,
    grouped = false,
    groupLimit = 5,
    clearDoneAfter,
    expanded: expandedProp,
    defaultExpanded = [],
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
    ref,
    onPointerEnter,
    onPointerLeave,
    onFocus,
    onBlur,
    ...rest
}: TaskListProps) {
    const labels = useFamilyLabels(TASK_LIST_LABELS);
    const id = useId();
    const titleId = `task-list-${id}`;
    const nameId = (item: TaskItem) => `task-list-${id}-${item.id}`;
    const groupId = (group: TaskGroup) => `task-list-${id}-${group}`;
    const [expanded, setExpanded] = useControllableState<TaskGroup[]>({
        value: expandedProp,
        defaultValue: defaultExpanded,
        onChange: onExpandedChange,
    });

    const callbacks: Record<TaskAction, ((taskId: string) => void) | undefined> = {
        cancel: onCancel,
        pause: onPause,
        resume: onResume,
        retry: onRetry,
        open: onOpen,
        remove: onRemove,
    };
    const actionLabel: Record<TaskAction, string> = {
        cancel: labels.taskListCancel,
        pause: labels.taskListPause,
        resume: labels.taskListResume,
        retry: labels.taskListRetry,
        open: labels.taskListOpen,
        remove: labels.taskListRemove,
    };
    const stateWord = (state: TaskState): string | undefined =>
        ({
            queued: labels.taskListQueued,
            running: undefined,
            paused: labels.taskListPaused,
            done: labels.taskListDone,
            failed: labels.taskListFailed,
            cancelled: labels.taskListCancelled,
        })[state];
    const groupName: Record<TaskGroup, string> = {
        failed: labels.taskListGroupFailed,
        running: labels.taskListGroupRunning,
        waiting: labels.taskListGroupWaiting,
        finished: labels.taskListGroupFinished,
    };

    const shownActions = (item: TaskItem): TaskAction[] =>
        taskActions(item.state, item.pausable).filter((action) => callbacks[action] !== undefined);
    const parts = (item: TaskItem): string[] => {
        const word = stateWord(item.state);
        const given = item.readout ? item.readout.split(' · ') : [];
        return word === undefined ? given : [word, ...given];
    };
    const valueText = (item: TaskItem): string | undefined => {
        const word = stateWord(item.state);
        if (word === undefined) return item.readout || undefined;
        return item.readout ? `${word}, ${item.readout}` : word;
    };
    const barValue = (item: TaskItem): number | null =>
        item.state === 'queued' ? 0 : (item.value ?? null);

    const unfinished = items.some((item) => ['queued', 'running', 'paused'].includes(item.state));
    const finished = items.some((item) => item.state === 'done' || item.state === 'cancelled');

    const sections = grouped
        ? groupTasks(items).map(({ group, items: members }) => {
              const open = expanded.includes(group);
              return {
                  group: group as TaskGroup | null,
                  items: members,
                  shown: open ? members : members.slice(0, groupLimit),
                  more: members.length > groupLimit,
                  open,
              };
          })
        : [{ group: null as TaskGroup | null, items, shown: items, more: false, open: false }];
    const shownIds = sections.flatMap(({ shown }) => shown.map((item) => item.id));

    const toggle = (group: TaskGroup) =>
        setExpanded(
            expanded.includes(group)
                ? expanded.filter((open) => open !== group)
                : [...expanded, group],
        );

    // ---- Focus: where it goes when the focused button or its row leaves ---------------------
    const root = useRef<HTMLDivElement | null>(null);
    const rows = useRef(new Map<string, HTMLElement>());
    const focused = useRef<{ id: string; position: number; el: HTMLElement } | null>(null);
    const order = useRef<string[]>([]);

    const actionsOf = (taskId: string): HTMLElement[] => {
        const row = rows.current.get(taskId);
        if (row === undefined || !row.isConnected) return [];
        return [...row.querySelectorAll<HTMLElement>('[data-slot="task-list-action"]')];
    };

    // ---- Outcomes and self-clearing ---------------------------------------------------------
    const [spoken, setSpoken] = useState('');
    const before = useRef<Seen[] | null>(null);
    const timers = useRef(new Map<string, Timer>());
    const cleared = useRef(new Set<string>());
    const inside = useRef({ pointer: false, focus: false });
    const latest = useRef({ onRemove, clearDoneAfter, items });
    useEffect(() => {
        latest.current = { onRemove, clearDoneAfter, items };
    });

    const held = () => inside.current.pointer || inside.current.focus;
    const arm = (taskId: string, entry: Timer) => {
        entry.at = Date.now();
        entry.handle = setTimeout(() => {
            timers.current.delete(taskId);
            if (cleared.current.has(taskId)) return;
            cleared.current.add(taskId);
            latest.current.onRemove?.(taskId);
        }, entry.left);
    };
    const hold = () => {
        const now = Date.now();
        for (const entry of timers.current.values()) {
            if (entry.handle === undefined) continue;
            clearTimeout(entry.handle);
            entry.handle = undefined;
            entry.left = Math.max(entry.left - (now - entry.at), 0);
        }
    };
    const release = () => {
        if (held()) return;
        for (const [taskId, entry] of timers.current) {
            if (entry.handle !== undefined) continue;
            entry.left = Math.max(entry.left, 1000);
            arm(taskId, entry);
        }
    };

    // After each commit: say an outcome, move a focus that was lost, keep the clearing timers.
    useLayoutEffect(() => {
        const now = seen(items);
        if (before.current !== null) {
            const outcome = taskOutcome(before.current, now);
            if (outcome !== null) {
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
            }
        }
        before.current = now;

        const was = focused.current;
        const host = root.current;
        if (was !== null && !was.el.isConnected && host !== null) {
            const active = document.activeElement;
            if (active === null || active === document.body) {
                const own = actionsOf(was.id);
                let target: HTMLElement | undefined = own[was.position] ?? own[0];
                if (target === undefined) {
                    const at = order.current.indexOf(was.id);
                    const after = order.current.slice(at + 1);
                    const earlier = order.current.slice(0, Math.max(at, 0)).reverse();
                    for (const other of [...after, ...earlier]) {
                        target = actionsOf(other)[0];
                        if (target !== undefined) break;
                    }
                }
                (
                    target ??
                    host.closest<HTMLElement>('[data-slot="popover-panel"]') ??
                    host
                ).focus();
            }
        }
        order.current = shownIds;
        // eslint-disable-next-line react-hooks/exhaustive-deps -- runs on a new task array only
    }, [items, grouped, expanded, groupLimit]);

    useEffect(() => {
        const map = timers.current;
        const done = new Set(
            clearDoneAfter === undefined
                ? []
                : items.filter((item) => item.state === 'done').map((item) => item.id),
        );
        for (const [taskId, entry] of map) {
            if (done.has(taskId)) continue;
            if (entry.handle !== undefined) clearTimeout(entry.handle);
            map.delete(taskId);
        }
        if (clearDoneAfter === undefined) return;
        for (const taskId of done) {
            if (map.has(taskId) || cleared.current.has(taskId)) continue;
            const entry: Timer = { left: clearDoneAfter, at: Date.now() };
            map.set(taskId, entry);
            if (!held()) arm(taskId, entry);
        }
    }, [items, clearDoneAfter]);

    useEffect(() => {
        const map = timers.current;
        return () => {
            for (const entry of map.values())
                if (entry.handle !== undefined) clearTimeout(entry.handle);
            map.clear();
        };
    }, []);

    const row = (item: TaskItem) => {
        const word = stateWord(item.state);
        const tone = taskTone(item) ?? undefined;
        const failedWithError = item.state === 'failed' && Boolean(item.error);
        return (
            <li
                key={item.id}
                ref={(node) => {
                    if (node) rows.current.set(item.id, node);
                }}
                data-slot="task-list-item"
                data-state={item.state}
                className={TASK_LIST_ITEM}
            >
                <span data-slot="task-list-icon" aria-hidden="true" className={TASK_LIST_ICON}>
                    {icon !== undefined ? (
                        icon({ item })
                    ) : item.kind === 'upload' ? (
                        <UploadIcon />
                    ) : item.kind === 'download' ? (
                        <DownloadIcon />
                    ) : null}
                </span>
                <div className={TASK_LIST_MAIN}>
                    <span
                        id={nameId(item)}
                        data-slot="task-list-name"
                        title={item.name}
                        className={TASK_LIST_NAME}
                    >
                        {item.name}
                    </span>
                    <span
                        data-slot="task-list-readout"
                        aria-hidden="true"
                        className={TASK_LIST_READOUT}
                    >
                        {parts(item).map((part, at) => (
                            <Fragment key={at}>
                                {at > 0 ? ' · ' : null}
                                {at === 0 && word !== undefined ? (
                                    <span
                                        data-slot="task-list-state"
                                        className={cn(
                                            TASK_LIST_PART,
                                            TASK_LIST_STATE,
                                            item.state === 'failed' && TASK_LIST_STATE_FAILED,
                                        )}
                                    >
                                        {part}
                                    </span>
                                ) : (
                                    <span className={TASK_LIST_PART}>{part}</span>
                                )}
                            </Fragment>
                        ))}
                    </span>
                    <ProgressBar
                        size="sm"
                        readoutPosition="none"
                        aria-labelledby={nameId(item)}
                        value={barValue(item)}
                        max={item.max}
                        tone={tone}
                        readout={valueText(item)}
                        detail={failedWithError ? undefined : item.detail}
                    />
                    {failedWithError ? (
                        <p data-slot="task-list-error" className={TASK_LIST_ERROR}>
                            {item.error}
                        </p>
                    ) : null}
                </div>
                <div className={TASK_LIST_ACTIONS}>
                    {shownActions(item).map((action, position) => {
                        const Glyph = GLYPH[action];
                        return (
                            <button
                                key={position}
                                type="button"
                                data-slot="task-list-action"
                                className={TASK_LIST_ACTION}
                                aria-label={actionLabel[action]}
                                title={actionLabel[action]}
                                aria-describedby={nameId(item)}
                                onClick={() => callbacks[action]?.(item.id)}
                            >
                                <Glyph className={TASK_LIST_GLYPH} />
                            </button>
                        );
                    })}
                </div>
            </li>
        );
    };

    return (
        <div
            {...rest}
            ref={(node) => {
                root.current = node;
                if (typeof ref === 'function') ref(node);
                else if (ref) ref.current = node;
            }}
            data-slot="task-list"
            tabIndex={-1}
            className={cn(TASK_LIST, className)}
            onPointerEnter={(event) => {
                onPointerEnter?.(event);
                inside.current.pointer = true;
                hold();
            }}
            onPointerLeave={(event) => {
                onPointerLeave?.(event);
                inside.current.pointer = false;
                release();
            }}
            onFocus={(event) => {
                onFocus?.(event);
                inside.current.focus = true;
                hold();
                const target = event.target as HTMLElement;
                const at = target.closest<HTMLElement>('[data-slot="task-list-item"]');
                if (target.dataset.slot !== 'task-list-action' || at === null) {
                    focused.current = null;
                    return;
                }
                const taskId = [...rows.current].find(([, el]) => el === at)?.[0];
                const position = [...at.querySelectorAll('[data-slot="task-list-action"]')].indexOf(
                    target,
                );
                focused.current =
                    taskId === undefined ? null : { id: taskId, position, el: target };
            }}
            onBlur={(event) => {
                onBlur?.(event);
                const next = event.relatedTarget as Node | null;
                if (next !== null && root.current?.contains(next)) return;
                inside.current.focus = false;
                release();
            }}
        >
            <div data-slot="task-list-head" className={TASK_LIST_HEAD}>
                <span id={titleId} data-slot="task-list-title" className={TASK_LIST_TITLE}>
                    {label ?? labels.taskListName}
                    <span aria-hidden="true" className={TASK_LIST_COUNT}>
                        {items.length}
                    </span>
                </span>
                <div className={TASK_LIST_HEAD_ACTIONS}>
                    {unfinished && onCancelAll !== undefined ? (
                        <button
                            type="button"
                            data-slot="task-list-head-action"
                            className={TASK_LIST_HEAD_ACTION}
                            onClick={() => onCancelAll()}
                        >
                            {labels.taskListCancelAll}
                        </button>
                    ) : null}
                    {finished && onClearFinished !== undefined ? (
                        <button
                            type="button"
                            data-slot="task-list-head-action"
                            className={TASK_LIST_HEAD_ACTION}
                            onClick={() => onClearFinished()}
                        >
                            {labels.taskListClearFinished}
                        </button>
                    ) : null}
                    {headAction}
                </div>
            </div>
            <p
                data-slot="task-list-status"
                role="status"
                className={items.length === 0 ? TASK_LIST_STATUS_SHOWN : TASK_LIST_STATUS}
            >
                {items.length === 0 ? labels.taskListEmpty : spoken}
            </p>
            <div className={grouped ? TASK_LIST_SCROLL : undefined}>
                {sections.map((section) => (
                    <div
                        key={section.group ?? 'all'}
                        data-slot={section.group ? 'task-list-group' : undefined}
                    >
                        {section.group ? (
                            <h3
                                id={groupId(section.group)}
                                data-slot="task-list-group-heading"
                                className={cn(
                                    TASK_LIST_GROUP_HEADING,
                                    TASK_LIST_GROUP_HEADING_STICKY,
                                )}
                            >
                                {groupName[section.group]}
                                <span className={TASK_LIST_GROUP_COUNT}>
                                    {section.items.length}
                                </span>
                            </h3>
                        ) : null}
                        <ul
                            aria-labelledby={section.group ? groupId(section.group) : titleId}
                            className={TASK_LIST_LIST}
                        >
                            {section.shown.map(row)}
                        </ul>
                        {section.group && section.more ? (
                            <button
                                type="button"
                                data-slot="task-list-group-more"
                                className={TASK_LIST_GROUP_MORE}
                                onClick={() => toggle(section.group!)}
                            >
                                {section.open
                                    ? labels.taskListShowFewer
                                    : formatLabel(labels.taskListShowAll, {
                                          count: String(section.items.length),
                                      })}
                            </button>
                        ) : null}
                    </div>
                ))}
            </div>
        </div>
    );
}
