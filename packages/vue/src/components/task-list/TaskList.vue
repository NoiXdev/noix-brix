<script setup lang="ts">
import {
    TASK_LIST_LABELS,
    createTaskClearer,
    formatLabel,
    groupTasks,
    taskActions,
    taskOutcome,
    taskTone,
    type TaskAction,
    type TaskClearer,
    type TaskGroup,
    type TaskState,
} from '@noix-dev/brix-core';
import { computed, onBeforeUnmount, onMounted, ref, useAttrs, useId, watch } from 'vue';
import type { Component, HTMLAttributes } from 'vue';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useListened } from '../../lib/listened';
import { cn } from '../../lib/cn';
import type { ElementPassThrough } from '../../lib/passThrough';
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
    TASK_LIST_GROUP_SEPARATOR,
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
 * when done, Try again and Remove when failed or cancelled. A button is drawn only while its event
 * is listened for, and is described by the task's name. The buttons are keyed by position, so a
 * focused Pause that becomes Resume keeps focus; when the focused button's row loses that position
 * focus moves to the row's first action, and when the row leaves, to the next remaining row's
 * first action, else the previous one's, else the panel the list is in, else the list's root. The
 * head offers Cancel all while something is unfinished and Clear finished while something is done
 * or cancelled, each only while listened for.
 *
 * With `grouped`, the rows are drawn by state in a fixed order (failed first, then running,
 * waiting and finished), each group's first `groupLimit` rows and a button that shows the rest
 * (`v-model:expanded`), under sticky headings in a region of its own that scrolls at 26rem.
 *
 * The status line says outcomes only, one at a time and never at mount (`taskOutcome` in core): a
 * failure, else every task finished, else the first task that finished; never progress or a
 * cancel. With no task it shows the empty label. With `clearDoneAfter`, a done task is removed
 * (`remove` emitted once per id) that many ms after it is first seen done, never a failed or
 * cancelled one, held while the pointer or focus is inside the list and restarted with at least a
 * second when both leave. `class` and every other attribute land on the root.
 */
defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<
        {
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
            /** Merged over the root's own classes, through `tailwind-merge`. */
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ Omit<
            ElementPassThrough,
            'onCancel' | 'onPause' | 'onResume' | 'onRetry' | 'onOpen' | 'onRemove'
        >
    >(),
    {
        label: undefined,
        grouped: false,
        groupLimit: 5,
        clearDoneAfter: undefined,
        class: undefined,
    },
);

const emit = defineEmits<{
    /** A task's Cancel was pressed: emitted with its id. */
    (e: 'cancel', id: string): void;
    /** A running task's Pause was pressed (with `pausable`). */
    (e: 'pause', id: string): void;
    /** A paused task's Resume was pressed. */
    (e: 'resume', id: string): void;
    /** A failed or cancelled task's Try again was pressed. */
    (e: 'retry', id: string): void;
    /** A done task's Open was pressed. */
    (e: 'open', id: string): void;
    /** A finished task's Remove was pressed, or `clearDoneAfter` ran out: the caller removes it. */
    (e: 'remove', id: string): void;
    /** The head's Cancel all was pressed. */
    (e: 'cancel-all'): void;
    /** The head's Clear finished was pressed. */
    (e: 'clear-finished'): void;
}>();

/** The groups shown in full; the others show their first `groupLimit` rows. */
const expanded = defineModel<TaskGroup[]>('expanded', { default: () => [] });

defineSlots<{
    /** The glyph before a task's name, over the `kind` glyph. */
    icon?: (props: { item: TaskItem }) => unknown;
    /** More controls at the end of the head, after the list's own actions. */
    'head-action'?: () => unknown;
}>();

const attrs = useAttrs();
const listened = useListened();
const labels = useFamilyLabels(TASK_LIST_LABELS);
const id = useId();
const titleId = `task-list-${id}`;
// A caller's id may hold a space or another character an idref cannot carry.
const nameId = (item: TaskItem) => `task-list-${id}-${encodeURIComponent(item.id)}`;
const groupId = (group: TaskGroup) => `task-list-${id}-${group}`;

const rootAttrs = (): Record<string, unknown> => ({ ...attrs });

const LISTENER: Record<TaskAction, `on${string}`> = {
    cancel: 'onCancel',
    pause: 'onPause',
    resume: 'onResume',
    retry: 'onRetry',
    open: 'onOpen',
    remove: 'onRemove',
};
const GLYPH: Record<TaskAction, Component> = {
    cancel: CircleStopIcon,
    pause: PauseIcon,
    resume: PlayIcon,
    retry: RotateCcwIcon,
    open: ExternalLinkIcon,
    remove: XIcon,
};

const actionLabel = (action: TaskAction): string =>
    ({
        cancel: labels.value.taskListCancel,
        pause: labels.value.taskListPause,
        resume: labels.value.taskListResume,
        retry: labels.value.taskListRetry,
        open: labels.value.taskListOpen,
        remove: labels.value.taskListRemove,
    })[action];

const stateWord = (state: TaskState): string | undefined =>
    ({
        queued: labels.value.taskListQueued,
        running: undefined,
        paused: labels.value.taskListPaused,
        done: labels.value.taskListDone,
        failed: labels.value.taskListFailed,
        cancelled: labels.value.taskListCancelled,
    })[state];

const groupName = (group: TaskGroup): string =>
    ({
        failed: labels.value.taskListGroupFailed,
        running: labels.value.taskListGroupRunning,
        waiting: labels.value.taskListGroupWaiting,
        finished: labels.value.taskListGroupFinished,
    })[group];

const shownActions = (item: TaskItem): TaskAction[] =>
    taskActions(item.state, item.pausable).filter((action) => listened(LISTENER[action]));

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

const unfinished = computed(() =>
    props.items.some((item) => ['queued', 'running', 'paused'].includes(item.state)),
);
const finished = computed(() =>
    props.items.some((item) => item.state === 'done' || item.state === 'cancelled'),
);

const groups = computed(() =>
    groupTasks(props.items).map(({ group, items }) => {
        const open = expanded.value.includes(group);
        return {
            group,
            items,
            shown: open ? items : items.slice(0, props.groupLimit),
            more: items.length > props.groupLimit,
            open,
        };
    }),
);

function toggle(group: TaskGroup): void {
    expanded.value = expanded.value.includes(group)
        ? expanded.value.filter((open) => open !== group)
        : [...expanded.value, group];
}

/** What is drawn: the groups with `grouped`, else one section of every row, with no heading. */
const sections = computed(() =>
    props.grouped
        ? groups.value
        : [{ group: null, items: props.items, shown: props.items, more: false, open: false }],
);

/** The ids of the rows on screen, in the order they are drawn. */
const shownIds = computed(() =>
    sections.value.flatMap(({ shown }) => shown.map((item) => item.id)),
);

// ---- Focus: where it goes when the focused button or its row leaves -------------------------
const root = ref<HTMLElement | null>(null);
const rows = new Map<string, HTMLElement>();
const rowRef = (taskId: string) => (el: unknown) => {
    if (el instanceof HTMLElement) rows.set(taskId, el);
};
let focused: { id: string; position: number; el: HTMLElement } | null = null;
let order: string[] = [];

function actionsOf(taskId: string): HTMLElement[] {
    const row = rows.get(taskId);
    if (row === undefined || !row.isConnected) return [];
    return [...row.querySelectorAll<HTMLElement>('[data-slot="task-list-action"]')];
}

function refocus(): void {
    const was = focused;
    if (was === null || was.el.isConnected || root.value === null) return;
    const active = document.activeElement;
    if (active !== null && active !== document.body) return;
    const own = actionsOf(was.id);
    let target: HTMLElement | undefined = own[was.position] ?? own[0];
    if (target === undefined) {
        const at = order.indexOf(was.id);
        const after = order.slice(at + 1);
        const before = order.slice(0, Math.max(at, 0)).reverse();
        for (const other of [...after, ...before]) {
            target = actionsOf(other)[0];
            if (target !== undefined) break;
        }
    }
    (
        target ??
        root.value.closest<HTMLElement>('[data-slot="popover-panel"]') ??
        root.value
    ).focus();
}

// ---- Outcomes and self-clearing --------------------------------------------------------------
const spoken = ref('');
let before = props.items.map(({ id: taskId, state, tone }) => ({ id: taskId, state, tone }));

let pointerInside = false;
let focusInside = false;
let mounted = false;
let clearer: TaskClearer | null = null;

const syncTimers = () => clearer?.sync(props.items, props.clearDoneAfter);
const syncHeld = () => clearer?.setHeld(pointerInside || focusInside);

/** Forgets the rows that are no longer drawn, so a long-running list keeps no detached row. */
function pruneRows(): void {
    const shown = new Set(shownIds.value);
    for (const taskId of rows.keys()) if (!shown.has(taskId)) rows.delete(taskId);
}

function onPointerEnter(): void {
    pointerInside = true;
    syncHeld();
}
function onPointerLeave(): void {
    pointerInside = false;
    syncHeld();
}
function onFocusIn(event: FocusEvent): void {
    const target = event.target as HTMLElement | null;
    // The root takes focus from a click on a row's text or as the refocus fallback; that is not a
    // control, so it does not hold the timers.
    focusInside = target !== root.value;
    syncHeld();
    const row = target?.closest<HTMLElement>('[data-slot="task-list-item"]');
    if (target?.dataset.slot !== 'task-list-action' || !row) {
        focused = null;
        return;
    }
    const taskId = [...rows].find(([, el]) => el === row)?.[0];
    const position = [...row.querySelectorAll('[data-slot="task-list-action"]')].indexOf(target);
    focused = taskId === undefined ? null : { id: taskId, position, el: target };
}
function onFocusOut(event: FocusEvent): void {
    const next = event.relatedTarget as Node | null;
    if (next !== null && root.value?.contains(next)) return;
    focusInside = false;
    syncHeld();
}

onMounted(() => {
    mounted = true;
    clearer = createTaskClearer((taskId) => emit('remove', taskId));
    order = shownIds.value;
    syncTimers();
});

// A signature of the tasks' ids and states, so a task changed in place, a push and a splice are
// noticed as well as a new array.
const signature = () =>
    props.items
        .map(({ id: taskId, state, tone }) => `${taskId}\u0000${state}\u0000${tone ?? ''}`)
        .join('\u0001');

watch(
    signature,
    () => {
        if (!mounted) return;
        const items = props.items;
        const now = items.map(({ id: taskId, state, tone }) => ({ id: taskId, state, tone }));
        const outcome = taskOutcome(before, now);
        before = now;
        if (outcome !== null) {
            const item = items.find((task) => task.id === outcome.id);
            spoken.value =
                outcome.kind === 'all-done'
                    ? labels.value.taskListAllDone
                    : formatLabel(
                          outcome.kind === 'failed'
                              ? labels.value.taskListAnnounceFailed
                              : labels.value.taskListAnnounceDone,
                          { name: item?.name ?? '' },
                      );
        }
        // An emptied list forgets what it said, so an old outcome is never spoken again.
        if (items.length === 0) spoken.value = '';
        refocus();
        order = shownIds.value;
        pruneRows();
        syncTimers();
    },
    { flush: 'post' },
);
watch(
    shownIds,
    (ids) => {
        if (!mounted) return;
        order = ids;
        pruneRows();
    },
    { flush: 'post' },
);
watch(
    () => props.clearDoneAfter,
    () => mounted && syncTimers(),
);

onBeforeUnmount(() => clearer?.dispose());
</script>

<template>
    <div
        v-bind="rootAttrs()"
        ref="root"
        data-slot="task-list"
        tabindex="-1"
        :class="cn(TASK_LIST, props.class)"
        @pointerenter="onPointerEnter"
        @pointerleave="onPointerLeave"
        @focusin="onFocusIn"
        @focusout="onFocusOut"
    >
        <div data-slot="task-list-head" :class="TASK_LIST_HEAD">
            <span :id="titleId" data-slot="task-list-title" :class="TASK_LIST_TITLE"
                >{{ props.label ?? labels.taskListName
                }}<span aria-hidden="true" :class="TASK_LIST_COUNT">{{
                    props.items.length
                }}</span></span
            >
            <div :class="TASK_LIST_HEAD_ACTIONS">
                <button
                    v-if="unfinished && listened('onCancelAll')"
                    type="button"
                    data-slot="task-list-head-action"
                    :class="TASK_LIST_HEAD_ACTION"
                    @click="emit('cancel-all')"
                >
                    {{ labels.taskListCancelAll }}
                </button>
                <button
                    v-if="finished && listened('onClearFinished')"
                    type="button"
                    data-slot="task-list-head-action"
                    :class="TASK_LIST_HEAD_ACTION"
                    @click="emit('clear-finished')"
                >
                    {{ labels.taskListClearFinished }}
                </button>
                <slot name="head-action" />
            </div>
        </div>
        <p
            data-slot="task-list-status"
            role="status"
            :class="props.items.length === 0 ? TASK_LIST_STATUS_SHOWN : TASK_LIST_STATUS"
        >
            {{ props.items.length === 0 ? labels.taskListEmpty : spoken }}
        </p>
        <div :class="props.grouped ? TASK_LIST_SCROLL : undefined">
            <div
                v-for="section in sections"
                :key="section.group ?? 'all'"
                :data-slot="section.group ? 'task-list-group' : undefined"
            >
                <h3
                    v-if="section.group"
                    :id="groupId(section.group)"
                    data-slot="task-list-group-heading"
                    :class="cn(TASK_LIST_GROUP_HEADING, TASK_LIST_GROUP_HEADING_STICKY)"
                >
                    {{ groupName(section.group) }}<span :class="TASK_LIST_GROUP_SEPARATOR">, </span
                    ><span :class="TASK_LIST_GROUP_COUNT">{{ section.items.length }}</span>
                </h3>
                <ul
                    :aria-labelledby="section.group ? groupId(section.group) : titleId"
                    :class="TASK_LIST_LIST"
                >
                    <li
                        v-for="item in section.shown"
                        :key="item.id"
                        :ref="rowRef(item.id)"
                        data-slot="task-list-item"
                        :data-state="item.state"
                        :class="TASK_LIST_ITEM"
                    >
                        <span data-slot="task-list-icon" aria-hidden="true" :class="TASK_LIST_ICON">
                            <slot name="icon" :item="item">
                                <UploadIcon v-if="item.kind === 'upload'" />
                                <DownloadIcon v-else-if="item.kind === 'download'" />
                            </slot>
                        </span>
                        <div :class="TASK_LIST_MAIN">
                            <span
                                :id="nameId(item)"
                                data-slot="task-list-name"
                                :title="item.name"
                                :class="TASK_LIST_NAME"
                                >{{ item.name }}</span
                            >
                            <span
                                data-slot="task-list-readout"
                                aria-hidden="true"
                                :class="TASK_LIST_READOUT"
                                ><template v-for="(part, at) in parts(item)" :key="at"
                                    ><template v-if="at > 0"> · </template
                                    ><span
                                        v-if="at === 0 && stateWord(item.state) !== undefined"
                                        data-slot="task-list-state"
                                        :class="
                                            cn(
                                                TASK_LIST_PART,
                                                TASK_LIST_STATE,
                                                item.state === 'failed' && TASK_LIST_STATE_FAILED,
                                            )
                                        "
                                        >{{ part }}</span
                                    ><span v-else :class="TASK_LIST_PART">{{
                                        part
                                    }}</span></template
                                ></span
                            >
                            <ProgressBar
                                size="sm"
                                readout-position="none"
                                :aria-labelledby="nameId(item)"
                                :value="barValue(item)"
                                :max="item.max"
                                :tone="taskTone(item) ?? undefined"
                                :readout="valueText(item)"
                                :detail="
                                    item.state === 'failed' && item.error ? undefined : item.detail
                                "
                            />
                            <p
                                v-if="item.state === 'failed' && item.error"
                                data-slot="task-list-error"
                                :class="TASK_LIST_ERROR"
                            >
                                {{ item.error }}
                            </p>
                        </div>
                        <div :class="TASK_LIST_ACTIONS">
                            <button
                                v-for="(action, position) in shownActions(item)"
                                :key="position"
                                type="button"
                                data-slot="task-list-action"
                                :class="TASK_LIST_ACTION"
                                :aria-label="actionLabel(action)"
                                :title="actionLabel(action)"
                                :aria-describedby="nameId(item)"
                                @click="emit(action as 'cancel', item.id)"
                            >
                                <component :is="GLYPH[action]" :class="TASK_LIST_GLYPH" />
                            </button>
                        </div>
                    </li>
                </ul>
                <button
                    v-if="section.group && section.more"
                    type="button"
                    data-slot="task-list-group-more"
                    :class="TASK_LIST_GROUP_MORE"
                    @click="toggle(section.group)"
                >
                    {{
                        section.open
                            ? labels.taskListShowFewer
                            : formatLabel(labels.taskListShowAll, {
                                  count: String(section.items.length),
                              })
                    }}
                </button>
            </div>
        </div>
    </div>
</template>
